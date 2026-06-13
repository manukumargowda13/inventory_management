#!/usr/bin/env python3
# ==========================================
# BHARAT KIRANA SMART INVENTORY - AI ANALYTICS
# ==========================================
# Professional AI-powered inventory analytics engine
# Analyzes stock levels, predicts low stock, and provides smart insights

import json
import sys
import os
from datetime import datetime

# Try to import MySQL connector, but handle gracefully if not available
try:
    import mysql.connector
except ImportError:
    print(json.dumps({
        'success': False,
        'message': 'MySQL connector not available. Using demo mode.',
        'timestamp': datetime.now().strftime('%d %b %Y, %H:%M:%S')
    }))
    sys.exit(0)

class InventoryAI:
    """AI-powered inventory analysis and stock prediction engine"""
    
    def __init__(self):
        """Initialize database connection"""
        self.db_config = {
            'host': os.getenv('DB_HOST', 'localhost'),
            'user': os.getenv('DB_USER', 'root'),
            'password': os.getenv('root1305', ''),
            'database': os.getenv('DB_NAME', 'inventory_db')
        }
        self.conn = None
        self.cursor = None
    
    def connect(self):
        """Establish database connection"""
        try:
            self.conn = mysql.connector.connect(**self.db_config)
            self.cursor = self.conn.cursor(dictionary=True)
            return True
        except Exception as err:
            return False
    
    def disconnect(self):
        """Close database connection safely"""
        try:
            if self.cursor:
                self.cursor.close()
            if self.conn:
                self.conn.close()
        except:
            pass
    
    def analyze_stock_levels(self):
        """Analyze inventory stock levels and identify critical products"""
        if not self.connect():
            return None
        
        try:
            # Fetch all products with their details
            query = """
                SELECT p.product_id, p.name, p.quantity, p.price, 
                       c.name as category, p.supplier_name,
                       (p.quantity * p.price) as stock_value
                FROM products p
                LEFT JOIN categories c ON p.category_id = c.id
                ORDER BY p.quantity ASC
            """
            self.cursor.execute(query)
            products = self.cursor.fetchall()
            
            # Categorize products by stock level
            low_stock = [p for p in products if p['quantity'] < 5]
            critical_stock = [p for p in products if p['quantity'] == 0]
            healthy_stock = [p for p in products if p['quantity'] >= 5]
            
            # Calculate metrics
            total_products = len(products)
            total_inventory_value = sum(float(p['stock_value'] or 0) for p in products)
            average_stock_value = total_inventory_value / total_products if total_products > 0 else 0
            
            analysis = {
                'timestamp': datetime.now().strftime('%d %b %Y, %H:%M:%S'),
                'total_products': total_products,
                'total_inventory_value': round(total_inventory_value, 2),
                'average_stock_value': round(average_stock_value, 2),
                'low_stock_count': len(low_stock),
                'critical_stock_count': len(critical_stock),
                'healthy_stock_count': len(healthy_stock),
                'low_stock_products': [
                    {
                        'id': p['product_id'],
                        'name': p['name'],
                        'quantity': p['quantity'],
                        'category': p['category'],
                        'supplier': p['supplier_name'],
                        'value': round(float(p['stock_value'] or 0), 2)
                    } for p in low_stock
                ],
                'critical_stock_products': [
                    {
                        'id': p['product_id'],
                        'name': p['name'],
                        'category': p['category'],
                        'supplier': p['supplier_name']
                    } for p in critical_stock
                ]
            }
            
            return analysis
            
        except Exception as err:
            return None
        finally:
            self.disconnect()
    
    def generate_insights(self):
        """Generate AI-powered inventory insights and recommendations"""
        analysis = self.analyze_stock_levels()
        
        if not analysis:
            return {
                'success': False,
                'message': 'Failed to generate insights',
                'timestamp': datetime.now().strftime('%d %b %Y, %H:%M:%S')
            }
        
        insights = {
            'success': True,
            'timestamp': analysis['timestamp'],
            'summary': self._generate_summary(analysis),
            'warnings': self._generate_warnings(analysis),
            'recommendations': self._generate_recommendations(analysis),
            'metrics': {
                'total_products': analysis['total_products'],
                'total_value': f"₹{analysis['total_inventory_value']:,.2f}",
                'low_stock_items': analysis['low_stock_count'],
                'critical_items': analysis['critical_stock_count'],
                'healthy_items': analysis['healthy_stock_count']
            },
            'detailed_analysis': analysis
        }
        
        return insights
    
    def _generate_summary(self, analysis):
        """Generate executive summary"""
        total = analysis['total_products']
        low = analysis['low_stock_count']
        critical = analysis['critical_stock_count']
        
        summary = f"Inventory Analysis Complete | "
        summary += f"Total Products: {total} | "
        summary += f"Low Stock Items: {low} | "
        summary += f"Critical Items: {critical} | "
        summary += f"Inventory Value: ₹{analysis['total_inventory_value']:,.2f}"
        
        return summary
    
    def _generate_warnings(self, analysis):
        """Generate critical warnings for inventory"""
        warnings = []
        
        if analysis['critical_stock_count'] > 0:
            warnings.append({
                'level': 'CRITICAL',
                'message': f"⚠️ {analysis['critical_stock_count']} product(s) have ZERO stock. Immediate restocking needed!",
                'count': analysis['critical_stock_count']
            })
        
        if analysis['low_stock_count'] > 0:
            warnings.append({
                'level': 'WARNING',
                'message': f"⚡ {analysis['low_stock_count']} product(s) have low stock (< 5 units)",
                'count': analysis['low_stock_count']
            })
        
        if not warnings:
            warnings.append({
                'level': 'SUCCESS',
                'message': '✅ All inventory levels are healthy!',
                'count': 0
            })
        
        return warnings
    
    def _generate_recommendations(self, analysis):
        """Generate smart recommendations"""
        recommendations = []
        
        if analysis['critical_stock_count'] > 0:
            recommendations.append({
                'priority': 'HIGH',
                'action': 'RESTOCK_IMMEDIATELY',
                'description': f"Restock {analysis['critical_stock_count']} out-of-stock product(s) urgently"
            })
        
        if analysis['low_stock_count'] > 0:
            recommendations.append({
                'priority': 'HIGH',
                'action': 'SCHEDULE_PURCHASE',
                'description': f"Schedule purchase orders for {analysis['low_stock_count']} low-stock items"
            })
        
        recommendations.append({
            'priority': 'MEDIUM',
            'action': 'MONITOR_INVENTORY',
            'description': 'Monitor inventory levels daily and set reorder points'
        })
        
        recommendations.append({
            'priority': 'LOW',
            'action': 'OPTIMIZE_STORAGE',
            'description': 'Review storage optimization and category distribution'
        })
        
        return recommendations

def main():
    """Main entry point for the inventory AI module"""
    ai = InventoryAI()
    insights = ai.generate_insights()
    
    # Output as JSON for Node.js backend to parse
    if insights:
        print(json.dumps(insights))
    else:
        print(json.dumps({'success': False, 'message': 'Analysis failed'}))

if __name__ == '__main__':
    main()